import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { standBeside } from './standBeside'

describe('standBeside', () => {
  it("stops the given distance from the thing, on the farmer's side", () => {
    expect(standBeside(vec2(10, 10), vec2(10, 14), 1)).toEqual(vec2(10, 11))
    expect(standBeside(vec2(0, 0), vec2(3, 4), 2.5)).toEqual(vec2(1.5, 2))
  })

  it('stays put when the farmer is already that close', () => {
    expect(standBeside(vec2(10, 10), vec2(10.5, 10), 1)).toEqual(vec2(10.5, 10))
  })
})
