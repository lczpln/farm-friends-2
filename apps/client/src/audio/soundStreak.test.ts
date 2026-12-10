import { describe, expect, it } from 'vitest'
import { SoundStreak } from './soundStreak'

describe('SoundStreak', () => {
  it('climbs the scale while the same sound comes back quickly, and stays on the top step', () => {
    const streak = new SoundStreak([0, 2, 4], 1000)
    expect([0, 500, 1000, 1500].map((t) => streak.next('enxada', t))).toEqual([0, 2, 4, 4])
  })

  it('starts again at the bottom after a pause, and keeps each sound apart', () => {
    const streak = new SoundStreak([0, 2, 4], 1000)
    streak.next('enxada', 0)
    expect(streak.next('regar', 100)).toBe(0)
    expect(streak.next('enxada', 200)).toBe(2)
    expect(streak.next('enxada', 1300)).toBe(0)
  })
})
