import { describe, expect, it } from 'vitest'
import { ChangeRow } from './changeRow'

describe('ChangeRow', () => {
  const sheet = {}
  it('adds up trades in a row, counting the pause from the last one', () => {
    const row = new ChangeRow(2000)
    expect([0, 2000, 4000, 6001].map((at) => row.add(10, at, sheet))).toEqual([10, 20, 30, 10])
  })
  it('starts over on another sheet, for a payment after a sale, and for money that is no trade', () => {
    const row = new ChangeRow(2000)
    row.add(10, 0, sheet)
    expect(row.add(10, 1, {})).toBe(10)
    row.add(10, 2, sheet)
    expect(row.add(-4, 3, sheet)).toBe(-4)
    expect(row.add(-4, 4)).toBe(-4)
    expect(row.add(-4, 5, sheet)).toBe(-4)
  })
})
