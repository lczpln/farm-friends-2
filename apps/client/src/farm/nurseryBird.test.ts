import { describe, expect, it } from 'vitest'
import { nurseryBird } from './nurseryBird'

describe('nursery birds', () => {
  it('pecks, hops along the isometric edge, turns back and returns to its perch', () => {
    const perch = nurseryBird(0, false, false)
    expect(nurseryBird(450, false, false).frame).toBe('viveiro-passaro-bicando')
    expect(nurseryBird(1130, false, false)).toMatchObject({ frame: 'viveiro-passaro-saltando', x: 4, y: -4 })
    expect(nurseryBird(2200, false, false)).toMatchObject({ x: 8, y: 4, flipX: true })
    expect(nurseryBird(4400, false, false)).toEqual(perch)
  })
  it('keeps the two birds out of step and respects reduced motion', () => {
    expect(nurseryBird(1130, true, false).frame).toBe('viveiro-passaro-pousado')
    for (const right of [true, false]) {
      expect(nurseryBird(1130, right, true)).toEqual(nurseryBird(0, right, true))
    }
  })
})
