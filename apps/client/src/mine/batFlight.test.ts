import { describe, expect, it } from 'vitest'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'
import { BAT_PATHS, ROOST } from '../constants/mineBats'
import { batCount, batPose, stirsRoost } from './batFlight'

describe('the deep mine roost', () => {
  it('adds perches only in the three crystal bands', () => {
    const floors = (start: number) => Array.from({ length: 5 }, (_, i) => batCount(start + i))
    expect(floors(11)).toEqual([0, 0, 0, 0, 0])
    expect(floors(16)).toEqual([1, 1, 1, 1, 1])
    expect(floors(21)).toEqual([2, 3, 2, 3, 2])
    expect(floors(26)).toEqual([4, 5, 6, 4, 5])
    expect(Math.max(...floors(26))).toBe(BAT_PATHS.length)
  })

  it('stays under the light map, so the dark and the torches fall on the bats', () => {
    expect(ROOST.depth).toBeLessThan(LIGHT_MAP_DEPTH)
  })

  it('can wake from a broken rock beyond footstep range', () => {
    const ore = { x: 12.5, y: 7.5 }
    expect(stirsRoost(ore, ROOST.approachTiles)).toBe(false)
    expect(stirsRoost(ore, ROOST.breakTiles)).toBe(true)
    expect(stirsRoost({ x: 11, y: 4.1 }, ROOST.approachTiles)).toBe(true)
    expect(stirsRoost({ x: 14, y: 14 }, ROOST.breakTiles)).toBe(false)
  })

  it('turns upright through each drawn pose, beats its wings and disappears into a seam', () => {
    const launch = ROOST.alertMs + ROOST.releaseFrameMs * ROOST.release.length
    for (const path of BAT_PATHS) {
      const at = (t: number) => batPose(path, path.delay + t)
      expect(at(-1)?.frame).toBe(ROOST.sleepFrame)
      expect(at(0)?.frame).toBe(ROOST.alertFrame)
      expect(ROOST.release.map((_, i) => at(ROOST.alertMs + i * ROOST.releaseFrameMs)?.frame)).toEqual(ROOST.release)
      expect(ROOST.beat.map((_, i) => at(launch + i * path.beat)?.frame)).toEqual(ROOST.beat)
      expect(at(launch + path.flight - 1)?.alpha).toBeLessThan(0.02)
      expect(at(launch + path.flight)).toBeNull()
    }
    expect(new Set(BAT_PATHS.map((path) => path.delay)).size).toBe(BAT_PATHS.length)
  })
})
