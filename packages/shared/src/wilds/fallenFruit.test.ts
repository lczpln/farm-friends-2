import { describe, expect, it } from 'vitest'
import { HOUR_MS } from '../constants/time'
import { isFallenFruitGone } from './fallenFruit'

describe('fruit a storm shakes down (#305)', () => {
  // 22:00 in Brasília (UTC-3) on 2026-12-16.
  const dropped = Date.UTC(2026, 11, 17, 1)

  it('lies on the grass until the Brasília day ends, then it is gone', () => {
    const fruit = { itemId: 'manga', droppedAt: dropped }
    expect(isFallenFruitGone(fruit, dropped)).toBe(false)
    expect(isFallenFruitGone(fruit, dropped + 2 * HOUR_MS - 1)).toBe(false)
    expect(isFallenFruitGone(fruit, dropped + 2 * HOUR_MS)).toBe(true)
  })
})
