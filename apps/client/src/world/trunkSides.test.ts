import { describe, expect, it } from 'vitest'
import { rowOf } from './trunkSides'

const row = (from: number, to: number) => (x: number) => x >= from && x < to

describe('rowOf', () => {
  it('reads the trunk the foot is in, and the nearest one when it leans off its foot', () => {
    expect(rowOf(row(-6, 5), 14)).toEqual({ left: -6, right: 5 })
    expect(rowOf(row(2, 13), 14)).toEqual({ left: 2, right: 13 })
    expect(rowOf(row(-9, -3), 14)).toEqual({ left: -9, right: -3 })
  })

  it('stops at the widest a trunk may be, so a skirt of needles is no trunk', () => {
    expect(rowOf(row(-40, 40), 14)).toEqual({ left: -14, right: 14 })
    expect(rowOf(() => false, 14)).toEqual({ left: 0, right: 0 })
  })
})
