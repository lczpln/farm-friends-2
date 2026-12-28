import { describe, expect, it } from 'vitest'
import { DOUBLE_TAP_MS } from '../constants/interaction'
import { isTooSoon } from './secondTap'

describe('isTooSoon', () => {
  it('lets no double tap through the bubble that asks for a second one, and holds no other bubble back', () => {
    expect(isTooSoon({ confirmed: true }, DOUBLE_TAP_MS)).toBe(true)
    expect(isTooSoon({ confirmed: true }, DOUBLE_TAP_MS + 1)).toBe(false)
    expect(isTooSoon({}, 0)).toBe(false)
  })
})
