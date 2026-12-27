import { describe, expect, it } from 'vitest'
import { MINE_FLOORS } from './constants'
import { MINE_MAP_FILES, mineMapFileOfFloor } from './mineMaps'

describe('mine floor maps', () => {
  it('plays each band of five floors on its own map', () => {
    const files = Array.from({ length: MINE_FLOORS }, (_, i) => mineMapFileOfFloor(i + 1))
    MINE_MAP_FILES.forEach((map, band) => expect(files.slice(band * 5, band * 5 + 5)).toEqual(Array(5).fill(map)))
  })

  it('has no map for a floor outside the mine', () => {
    expect(() => mineMapFileOfFloor(0)).toThrow()
    expect(() => mineMapFileOfFloor(MINE_FLOORS + 1)).toThrow()
    expect(() => mineMapFileOfFloor(1.5)).toThrow()
  })
})
