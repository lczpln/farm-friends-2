import { WILD_HIT_FEEL } from '../constants/wilds'

/**
 * A struck tree's lean (degrees) at `t` (0..1) of its shiver: away from the blow first (`away` = +1 or -1), then back
 * and forth `WILD_HIT_FEEL.shivers` times, dying out to standing still.
 */
export function shiverAngle(t: number, away: number): number {
  const dying = (1 - t) * (1 - t)
  return away * WILD_HIT_FEEL.shakeDegrees * dying * Math.cos(t * WILD_HIT_FEEL.shivers * Math.PI * 2)
}
