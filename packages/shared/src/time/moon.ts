import { DAY_MS } from '../constants/time'

/** The moon's phases in order, an eighth of its cycle each, from new to the last crescent. */
export const MOON_PHASES = [
  'nova',
  'crescente',
  'quarto-crescente',
  'crescente-gibosa',
  'cheia',
  'minguante-gibosa',
  'quarto-minguante',
  'minguante',
] as const
export type MoonPhase = (typeof MOON_PHASES)[number]

/** The moon at one moment. */
export interface Moon {
  phase: MoonPhase
  /** The share of its face that is lit, 0 (new) to 1 (full). */
  lit: number
}

const FULL_TURN = 360
const PHASE_DEGREES = FULL_TURN / MOON_PHASES.length
const J2000_MS = Date.UTC(2000, 0, 1, 12)

const sin = (degrees: number): number => Math.sin((degrees * Math.PI) / 180)

/**
 * How far the moon is ahead of the sun, in degrees: 0 new, 90 first quarter, 180 full. The real sky's (Meeus,
 * Astronomical Algorithms, ch. 48: the mean elongation and its largest corrections), right to within an hour or two.
 */
export function moonElongation(epochMs: number): number {
  const days = (epochMs - J2000_MS) / DAY_MS
  const elongation = 297.8502 + 12.190749117 * days
  const sunAnomaly = 357.5291 + 0.985600282 * days
  const moonAnomaly = 134.9634 + 13.06499295 * days
  const seen =
    elongation +
    6.289 * sin(moonAnomaly) -
    2.1 * sin(sunAnomaly) +
    1.274 * sin(2 * elongation - moonAnomaly) +
    0.658 * sin(2 * elongation) +
    0.214 * sin(2 * moonAnomaly) +
    0.11 * sin(elongation)
  return ((seen % FULL_TURN) + FULL_TURN) % FULL_TURN
}

/** The moon in the real sky at an instant. */
export function moonAt(epochMs: number): Moon {
  return moonOf(moonElongation(epochMs))
}

/** The moon in the middle of a phase. */
export function moonInPhase(phase: MoonPhase): Moon {
  return moonOf(MOON_PHASES.indexOf(phase) * PHASE_DEGREES)
}

function moonOf(elongation: number): Moon {
  return {
    phase: MOON_PHASES[Math.round(elongation / PHASE_DEGREES) % MOON_PHASES.length]!,
    lit: (1 - Math.cos((elongation * Math.PI) / 180)) / 2,
  }
}
