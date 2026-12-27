import { readFileSync } from 'node:fs'
import {
  CollisionGrid,
  FARM_MAP_FILES,
  loadTiledMap,
  tileToWorld,
  vec2,
  werewolfNight,
  worldToTile,
  type TiledMap,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { chooseLane, inView } from './werewolfLane'
import { WerewolfTiming } from './werewolfTiming'

describe('the crossing', () => {
  const view = (x: number, width = 360) => ({ x: x - width / 2, y: 120, width, height: 640 })
  const left = vec2(336, 344)
  const right = vec2(528, 600)

  it('does not count the neck under the HUD or off camera even when the original bush is still visible', () => {
    const camera = view(290)
    expect(inView(camera, left)).toBe(true)
    expect(inView(camera, right)).toBe(false)
    expect(inView(camera, vec2(290, camera.y + 5))).toBe(false)
    expect(inView(camera, vec2(290, camera.y + camera.height - 5))).toBe(false)
  })

  it.each(FARM_MAP_FILES)(
    'uses an existing pair on %s in either direction, including a single visible exit',
    (file) => {
      const url = new URL('../../../../maps/' + file + '.tmj', import.meta.url)
      const map = loadTiledMap(JSON.parse(readFileSync(url, 'utf8')) as TiledMap)
      const bushes = map.pieces
        .filter((p) => p.piece === 'arbusto')
        .map(({ position }) => tileToWorld(position.x, position.y, vec2()))
      for (const width of [320, 360]) {
        const lane = (x: number, preferEast: boolean) =>
          chooseLane(bushes, map.collision, view(x, width), [vec2(x, 390)], preferEast, () => true)
        expect(lane(432, true)).toEqual({ left, right, east: true })
        expect(lane(432, false)).toEqual({ left, right, east: false })
        expect(lane(290, false)).toEqual({ left, right, east: true })
        expect(lane(575, true)).toEqual({ left, right, east: false })
      }
    },
  )

  it('waits for an origin in view and a free diagonal, even if the obstruction is near the far end', () => {
    const grid = new CollisionGrid(40, 40)
    const player = vec2(290, 420)
    const lane = (feet = [player], clear = true) =>
      chooseLane([left, right], grid, view(player.x), feet, true, () => clear)
    expect(chooseLane([left, right], grid, view(100), [vec2(100, 420)], true, () => true)).toBeUndefined()
    expect(chooseLane([left], grid, view(290), [player], true, () => true)).toBeUndefined()
    expect(lane([player], false)).toBeUndefined()
    expect(lane([player, vec2(419, 469)])).toBeUndefined()
    expect(lane()).toBeDefined()
    const { x, y } = worldToTile(480, 536, vec2())
    grid.blockPolygon([vec2(x, y), vec2(x + 1, y), vec2(x + 1, y + 1), vec2(x, y + 1)])
    expect(lane()).toBeUndefined()
  })

  it('prefers a fully framed run to a closer offscreen destination', () => {
    const grid = new CollisionGrid(40, 40)
    const exit = vec2(660, 450)
    const camera = view(432)
    const player = vec2(562, 460)
    const lane = chooseLane([right, exit, left], grid, camera, [player], false, () => true)
    expect(lane).toEqual({ left, right, east: false })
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
