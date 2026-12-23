import { describe, expect, it } from 'vitest'
import { cartBubbles, cartRows } from './cartOptions'

describe('cart bubbles', () => {
  it('is one bubble that opens the list, however many stops were reached', () => {
    for (const reached of [[6], [1, 11], [1, 6, 11]]) {
      expect(cartBubbles(reached, undefined)).toMatchObject([{ opensList: true }])
      expect(cartRows(reached).map((o) => [o.stop, o.rowText])).toEqual(reached.map((f) => [f, `Andar ${f}`]))
    }
  })

  it('is locked while no other stop is reached', () => {
    expect(cartBubbles([], 6)).toMatchObject([{ stop: 6, empty: true, locked: true }])
    expect(cartBubbles([], undefined)).toEqual([])
  })
})
