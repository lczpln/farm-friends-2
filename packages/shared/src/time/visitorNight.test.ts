import { describe, expect, it } from 'vitest'
import { HOUR_MS } from '../constants/time'
import { werewolfDraw, werewolfNight } from './visitorNight'

describe('the full-moon visitor', () => {
  const evening = Date.parse('2026-12-23T19:00:00-03:00')
  it('keeps the evening across midnight and closes at five, only under the full moon', () => {
    expect(werewolfNight(evening - 1)).toBeUndefined()
    const night = werewolfNight(evening)
    expect(night).toBeDefined()
    expect(werewolfNight(evening + 10 * HOUR_MS - 1)).toBe(night)
    expect(werewolfNight(evening + 10 * HOUR_MS)).toBeUndefined()
    expect(werewolfNight(evening + 24 * HOUR_MS)).toBe(night! + 1)
    expect(werewolfNight(evening + 48 * HOUR_MS)).toBeUndefined()
  })

  it('gives one reproducible five-percent draw per farm, including howl-only and silent nights', () => {
    const night = werewolfNight(evening)!
    const farm = werewolfDraw('fazenda0', night)
    expect(farm.appears).toBe(true)
    farm.random()
    expect(werewolfDraw('fazenda0', night).appears).toBe(true)
    expect(werewolfDraw('fazenda1', night)).toMatchObject({ appears: false, howls: false })
    expect(werewolfDraw('fazenda4', night)).toMatchObject({ appears: false, howls: true })
    const wins = Array.from({ length: 10_000 }, (_, i) => werewolfDraw('farm' + i, night)).filter(
      (draw) => draw.appears,
    )
    expect(wins.length).toBeGreaterThan(440)
    expect(wins.length).toBeLessThan(560)
    expect(wins.every((draw) => draw.howls)).toBe(true)
  })
})
