import { describe, expect, it } from 'vitest'
import { receiptFit } from './receiptFit'

/** The label face's 12 px letters and the small one's 8; a dot is 4 in both. */
const widthOf = (text: string, small = false) =>
  [...text].reduce((sum, c) => sum + (c === '.' ? 4 : c === ' ' ? 8 : small ? 8 : 12), 0)
const room = { sum: 100, total: 200 }
const fit = (unit: number, most: number, bonus?: number) =>
  receiptFit({ kind: 'price', qty: 1, unit, bonus }, most, room, widthOf)

describe('the receipt of a discounted purchase', () => {
  it('gives up the word and the spaces only for an item whose largest purchase needs the room', () => {
    expect(fit(20, 10)).toEqual({ worded: true, spaced: true })
    expect(fit(120, 99)).toEqual({ worded: false, spaced: true })
    expect(fit(4300, 99)).toEqual({ worded: false, spaced: false })
  })
  it('leaves room for the digit a sale bonus may add', () => {
    expect(fit(95, 99)).toEqual({ worded: true, spaced: true })
    expect(fit(95, 99, 0.3)).toEqual({ worded: false, spaced: true })
  })
})
