/** Light by channel; 1 shows the art as bright as it was drawn, a lamp's heart goes past it. */
export interface LightShare {
  r: number
  g: number
  b: number
}

/** Adds a light of this `colour` and `strength` to `out`. */
export function addLightTo(out: LightShare, colour: number, strength: number): void {
  out.r += (((colour >> 16) & 0xff) / 0xff) * strength
  out.g += (((colour >> 8) & 0xff) / 0xff) * strength
  out.b += ((colour & 0xff) / 0xff) * strength
}
