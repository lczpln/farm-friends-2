import { describe, expect, it } from 'vitest'
import { groundBankCells } from './groundBankCells'

describe('groundBankCells', () => {
  it('wraps a three-tile ledge without leaving an earth bank across the road', () => {
    const cells = groundBankCells(7, 4, 2, { first: 2, last: 4 })
    expect(cells.filter((c) => c.side === 'left').map((c) => c.v)).toEqual([2, 2, 3, 3, 3, 2, 2])
    expect(cells.filter((c) => c.side === 'right' && c.corner).map((c) => [c.u, c.v])).toEqual([
      [4, 3],
      [6, 2],
    ])
  })

  it('lays the left side along the last row and the right side along the last column, counted from the front corner', () => {
    const cells = groundBankCells(3, 2, 2)
    expect(cells.filter((cell) => cell.side === 'left')).toEqual([
      { u: 0, v: 1, side: 'left', place: 0, corner: false },
      { u: 1, v: 1, side: 'left', place: 1, corner: false },
      { u: 2, v: 1, side: 'left', place: 0, corner: false },
    ])
    expect(cells.filter((cell) => cell.side === 'right')).toEqual([
      { u: 2, v: 0, side: 'right', place: 1, corner: false },
      { u: 2, v: 1, side: 'right', place: 0, corner: true },
    ])
  })
})
