/** A number between a range's ends, from the client's own dice (looks only: no rule hangs on it). */
export const between = (range: { min: number; max: number }): number =>
  range.min + Math.random() * (range.max - range.min)
