import { BAT_LIGHT } from '../constants/mineBats'
import { LUMA_WEIGHTS } from '../constants/pieceLighting'
import type { LightShare } from '../world/lightShare'

/** The tint of a bat under this light: mostly its brightness, a little of its colour, never past the cap. */
export function batTint(light: LightShare, pale: boolean): number {
  const value = light.r * LUMA_WEIGHTS.r + light.g * LUMA_WEIGHTS.g + light.b * LUMA_WEIGHTS.b
  if (value <= 0) return 0
  const shown = Math.min(BAT_LIGHT.cap, value * BAT_LIGHT.gain) * (pale ? BAT_LIGHT.paleShare : 1)
  const channel = (share: number): number =>
    Math.min(0xff, Math.round(0xff * shown * (1 + (share / value - 1) * BAT_LIGHT.colourShare)))
  return (channel(light.r) << 16) | (channel(light.g) << 8) | channel(light.b)
}
