import { readFileSync } from 'node:fs'
import {
  CollisionGrid,
  DEFAULT_SPAWN,
  FARM_MAP_FILES,
  loadTiledMap,
  tileToWorld,
  vec2,
  werewolfNight,
  type TiledMap,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { chooseLane, porchThickets, thicketsOffCamera } from './werewolfLane'
import { WerewolfTiming } from './werewolfTiming'

describe('the crossing', () => {
  it.each(FARM_MAP_FILES)('clears the actual %s porch and keeps the pair in 320 and 360 px cameras', (file) => {
    const url = new URL('../../../../maps/' + file + '.tmj', import.meta.url)
    const map = loadTiledMap(JSON.parse(readFileSync(url, 'utf8')) as TiledMap)
    const spawn = map.spawns.get(DEFAULT_SPAWN)!
    const player = tileToWorld(spawn.x, spawn.y, vec2())
    const bushes = porchThickets(spawn)
    for (const width of [320, 360]) {
      const view = { x: player.x - width / 2, y: player.y - 320, width, height: 640 }
      expect(chooseLane(bushes, map.collision, view, [player], () => true)).toBeDefined()
      expect(chooseLane(bushes, map.collision, { ...view, x: view.x + 50 }, [player], () => true)).toBeUndefined()
    }
  })

  it('prefers real bushes and waits out a blocked path, a hidden lane and people in the way', () => {
    const grid = new CollisionGrid(40, 40)
    const view = { x: -310, y: 100, width: 360, height: 720 }
    const player = { x: -128, y: 464 }
    const bushes = porchThickets({ x: 12.5, y: 16.5 })
    const real = bushes.map((p) => ({ ...p, scenery: false }))
    const lane = (clear = true, feet = [player]) => chooseLane([...bushes, ...real], grid, view, feet, () => clear)
    expect(lane()?.left).toBe(real[0])
    expect(lane(false)).toBeUndefined()
    expect(lane(true, [player, { x: -128, y: 510 }])).toBeUndefined()
    grid.blockPolygon([vec2(13, 17), vec2(14, 17), vec2(14, 18), vec2(13, 18)])
    expect(lane()).toBeUndefined()
  })

  it('waits until the last canopy leaves view before changing scenery at dusk or dawn', () => {
    const bushes = porchThickets({ x: 12.5, y: 16.5 })
    const view = { x: -288, y: 100, width: 320, height: 640 }
    expect(thicketsOffCamera(bushes, view)).toBe(false)
    expect(thicketsOffCamera(bushes, { ...view, x: 2 })).toBe(false)
    expect(thicketsOffCamera(bushes, { ...view, x: 100 })).toBe(true)
  })
})

describe('active outdoor time', () => {
  const night = werewolfNight(Date.parse('2026-12-23T19:00:00-03:00'))!
  it('waits through unavailable screens, warns even with muted audio, then delays the pass', () => {
    const timing = new WerewolfTiming('fazenda0', night, null)
    expect(timing.step(120_000, false)).toBe(false)
    expect(timing.step(90_000, true)).toBe(true)
    timing.step(120_000, false)
    timing.step(6_999, true)
    expect(timing.ready).toBe(false)
    timing.step(23_001, true)
    expect(timing.ready).toBe(true)
  })
  it('lets an already seen night and a howl-only night stay audible without another crossing', () => {
    for (const timing of [new WerewolfTiming('fazenda0', night, night), new WerewolfTiming('fazenda4', night, null)]) {
      expect(timing.step(90_000, true)).toBe(true)
      expect(timing.step(179_999, true)).toBe(false)
      expect(timing.step(300_001, true)).toBe(true)
      expect(timing.ready).toBe(false)
    }
  })
})
