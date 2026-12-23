import { describe, expect, it } from 'vitest'
import { cartArc, cartList } from './cartOptions'

describe('cart bubbles', () => {
  it('badges each reached stop with its floor, up to three', () => {
    for (const reached of [[6], [1, 11], [1, 6, 11]]) {
      const { options } = cartArc(reached, undefined)
      expect(options.map((o) => [o.badge, o.stop, o.label])).toEqual(reached.map((f) => [f, f, `Andar ${f}`]))
    }
  })

  it('greys the next stop while none is reached', () => {
    expect(cartArc([], 6).options).toMatchObject([{ badge: 6, empty: true }])
    expect(cartArc([], undefined).options).toEqual([])
  })

  it('opens a list of every stop when there are more than three', () => {
    const reached = [1, 6, 11, 16]
    const [only, ...rest] = cartArc(reached, undefined).options
    expect(rest).toEqual([])
    expect(only!.stop).toBeUndefined()
    const list = cartList(reached)
    expect(list.arrangement).toBe('list')
    expect(list.options.map((o) => [o.stop, o.rowText])).toEqual(reached.map((f) => [f, `Andar ${f}`]))
  })
})
