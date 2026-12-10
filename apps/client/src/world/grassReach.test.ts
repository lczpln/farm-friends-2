import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { footReaches, leansRight } from './grassReach'

describe('grass under a foot', () => {
  it('reaches as far across as twice up and down, as the iso ground lies', () => {
    const across = TILE_WIDTH * 0.35
    const down = TILE_HEIGHT * 0.35
    expect(footReaches(across - 1, 0, 0.35)).toBe(true)
    expect(footReaches(across + 1, 0, 0.35)).toBe(false)
    expect(footReaches(0, down - 1, 0.35)).toBe(true)
    expect(footReaches(0, down + 1, 0.35)).toBe(false)
  })

  it('leans away from the foot', () => {
    expect(leansRight(10, 4)).toBe(true)
    expect(leansRight(4, 10)).toBe(false)
  })
})
