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

  it('wraps both village exits without filling the missing corners', () => {
    const cells = groundBankCells(7, 7, 2, { first: 2, last: 4 }, { u: 6, first: 1, last: 3 })
    expect(cells.filter((c) => c.corner).every((c) => c.place === 0)).toBe(true)
    expect(cells.filter((c) => c.side === 'right' && c.u >= 5).map((c) => c.u)).toEqual([5, 6, 6, 6, 5, 5])
    expect(cells.filter((c) => c.side === 'left').map((c) => c.v)).toEqual([5, 5, 6, 6, 6, 5, 3])
  })

  it('only exposes the lower bank of the western threshold on the hill', () => {
    const cells = groundBankCells(7, 7, 2, undefined, { u: 0, first: 1, last: 3 })
    expect(cells.filter((c) => c.u === 0)).toEqual([{ u: 0, v: 3, side: 'left', place: 0, corner: false }])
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
