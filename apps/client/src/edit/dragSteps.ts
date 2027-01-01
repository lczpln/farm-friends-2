import { MOVE } from '../constants/edit'

/**
 * How many steps a finger has gone. The count held so far stands until the finger is well past the middle between two,
 * so one that rests right there never shakes the piece from place to place.
 */
export function dragSteps(travelled: number, step: number, held: number): number {
  const steps = travelled / step
  return Math.abs(steps - held) <= 0.5 + MOVE.holdSteps ? held : Math.round(steps)
}
