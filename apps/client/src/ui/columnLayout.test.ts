import { describe, expect, it } from 'vitest'
import { stackHeight, stackTops } from './columnLayout'

describe('stackTops', () => {
  it('centres the stack in the room', () => {
    expect(stackTops([10, 20], 4, 0, 54)).toEqual([10, 24])
  })

  it('starts at the top when the stack does not fit', () => {
    expect(stackTops([40, 40], 4, 6, 50)).toEqual([6, 50])
  })

  it('measures an empty stack as nothing', () => {
    expect(stackHeight([], 4)).toBe(0)
    expect(stackTops([], 4, 0, 10)).toEqual([])
  })
})
