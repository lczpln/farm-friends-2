import { describe, expect, it } from 'vitest'
import { DoubleTap } from './DoubleTap'

describe('DoubleTap', () => {
  it('fires on a second tap on the same cell within the window, once', () => {
    const taps = new DoubleTap(350)
    expect(taps.tap({ u: 3, v: 4 }, 1000)).toBe(false)
    expect(taps.tap({ u: 3, v: 4 }, 1300)).toBe(true)
    expect(taps.tap({ u: 3, v: 4 }, 1400)).toBe(false)
  })

  it('does not fire on another cell or after the window', () => {
    const taps = new DoubleTap(350)
    taps.tap({ u: 3, v: 4 }, 0)
    expect(taps.tap({ u: 3, v: 5 }, 100)).toBe(false)
    expect(taps.tap({ u: 3, v: 5 }, 600)).toBe(false)
  })
})
