import { WILD_HIT_FEEL } from '../constants/wilds'

/** How far a tree leans (degrees), how many times it goes back and forth, and for how long. */
export interface ShiverFeel {
  shakeDegrees: number
  shivers: number
  shakeMs: number
}

/**
 * A struck tree's lean (degrees) at `t` (0..1) of its shiver: away from the blow first (`away` = +1 or -1), then back
 * and forth, a blow's `WILD_HIT_FEEL` unless another feel is given, dying out to standing still.
 */
export function shiverAngle(t: number, away: number, feel: ShiverFeel = WILD_HIT_FEEL): number {
  const dying = (1 - t) * (1 - t)
  return away * feel.shakeDegrees * dying * Math.cos(t * feel.shivers * Math.PI * 2)
}
