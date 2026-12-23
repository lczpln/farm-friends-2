import { describe, expect, it } from 'vitest'
import { cartBubbles, cartRows } from './cartOptions'

describe('cart bubbles', () => {
  it('is one bubble that opens the list, however many stops were reached', () => {
    for (const reached of [[6], [1, 11], [1, 6, 11]]) {
      expect(cartBubbles(reached, undefined)).toMatchObject([{ opensList: true }])
      expect(cartRows(reached).map((o) => [o.stop, o.rowText])).toEqual(reached.map((f) => [f, `Andar ${f}`]))
    }
  })

  it('greys the next stop while none is reached', () => {
    expect(cartBubbles([], 6)).toMatchObject([{ stop: 6, empty: true, caption: { text: 'Andar 6' } }])
    expect(cartBubbles([], undefined)).toEqual([])
  })
})
