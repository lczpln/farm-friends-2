import { describe, expect, it } from 'vitest'
import { MINE_FLOORS } from './constants'
import { MINE_MAP_FILES, mineMapFileOfFloor } from './mineMaps'

describe('mine floor maps', () => {
  it('plays each band of five floors on its own map', () => {
    const files = Array.from({ length: MINE_FLOORS }, (_, i) => mineMapFileOfFloor(i + 1))
    expect(files.slice(0, 5).every((file) => file === MINE_MAP_FILES[0])).toBe(true)
    expect(files.slice(5, 10).every((file) => file === MINE_MAP_FILES[1])).toBe(true)
    expect(files.slice(10).every((file) => file === MINE_MAP_FILES[2])).toBe(true)
  })

  it('has no map for a floor outside the mine', () => {
    expect(() => mineMapFileOfFloor(0)).toThrow()
    expect(() => mineMapFileOfFloor(MINE_FLOORS + 1)).toThrow()
    expect(() => mineMapFileOfFloor(1.5)).toThrow()
  })
})
