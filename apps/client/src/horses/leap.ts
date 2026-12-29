import { HORSE_LEAP } from '../constants/horses'

export interface LeapMoment {
  /** How far along the straight line from the ground to the saddle: 0 to 1. */
  way: number
  /** How high over that line (px). */
  lift: number
}

/** Where a farmer is `share` (0 to 1) of the time into getting on a horse; getting off runs it backwards. */
export function leapAt(share: number): LeapMoment {
  const { takesOff, lands, arc } = HORSE_LEAP
  const flown = Math.min(1, Math.max(0, (share - takesOff) / (lands - takesOff)))
  return { way: flown * flown * (3 - 2 * flown), lift: Math.sin(Math.PI * flown) * arc }
}
