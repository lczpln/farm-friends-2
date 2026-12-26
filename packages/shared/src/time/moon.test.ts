import { describe, expect, it } from 'vitest'
import { HOUR_MS } from '../constants/time'
import { MOON_PHASES, moonAt, moonElongation, moonInPhase } from './moon'

/** Published instants (UTC) of the real moon, and how far it is ahead of the sun then. */
const KNOWN: readonly [name: string, at: number, degrees: number][] = [
  ['new, the eclipse of 2024-04-08', Date.UTC(2024, 3, 8, 18, 21), 0],
  ['full, the eclipse of 2025-03-14', Date.UTC(2025, 2, 14, 6, 55), 180],
  ['new, the eclipse of 2026-08-12', Date.UTC(2026, 7, 12, 17, 37), 0],
  ['full, 2026-12-24', Date.UTC(2026, 11, 24, 1, 28), 180],
]
/** The moon gains about half a degree on the sun every hour. */
const DEGREES_PER_HOUR = 0.51
const HOURS_OFF = 3

describe('the moon', () => {
  it.each(KNOWN)('is where the real one was: %s', (_name, at, degrees) => {
    const away = Math.abs(((moonElongation(at) - degrees + 540) % 360) - 180)
    expect(away).toBeLessThan(HOURS_OFF * DEGREES_PER_HOUR)
  })

  it('goes through its phases in order, in about 29.5 days', () => {
    const start = Date.UTC(2026, 11, 9, 0, 52)
    const seen: string[] = []
    for (let hour = 0; hour < 29.5 * 24 - 48; hour++) {
      const { phase } = moonAt(start + hour * HOUR_MS)
      if (seen.at(-1) !== phase) seen.push(phase)
    }
    expect(seen).toEqual(MOON_PHASES)
  })

  it('is dark when new, half lit in the quarters and whole when full', () => {
    expect(moonInPhase('nova')).toEqual({ phase: 'nova', lit: 0 })
    expect(moonInPhase('quarto-crescente').lit).toBeCloseTo(0.5)
    expect(moonInPhase('cheia')).toEqual({ phase: 'cheia', lit: 1 })
    expect(moonInPhase('minguante').lit).toBeCloseTo(moonInPhase('crescente').lit)
  })
})
