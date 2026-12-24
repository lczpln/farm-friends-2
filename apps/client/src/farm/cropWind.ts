import { CROP_SWAY } from '../constants/motion'

const TURN = Math.PI * 2

/** The wind over the crops: how hard it blows on the screen and how far its waves have come. */
export interface CropWind {
  /** -1 (all the way left) to 1 (right). */
  strength: number
  /** Waves passed so far. A running count, so a new wind changes their pace and never makes the field jump. */
  waves: number
}

/** The wind `deltaMs` later, blowing at `kmh` (negative: to the left). */
export function blowOnCrops(wind: CropWind, deltaMs: number, kmh: number): void {
  const target = Math.max(-1, Math.min(1, kmh / CROP_SWAY.fullKmh))
  wind.strength += (target - wind.strength) * Math.min(1, deltaMs / CROP_SWAY.easeMs)
  wind.waves += (deltaMs / 1000) * (CROP_SWAY.waveHz + CROP_SWAY.windWaveHz * Math.abs(wind.strength))
}

/** How far the top of the crop at (x, y) (world px) leans to the right, as a share of its height. */
export function cropLean({ strength, waves }: CropWind, x: number, y: number): number {
  const downwind = strength < 0 ? -1 : 1
  const along = (downwind * x) / CROP_SWAY.waveLength.x + y / CROP_SWAY.waveLength.y
  const own = x * 7.13 + y * 3.7
  const wave = Math.sin((waves - along) * TURN)
  const shiver = Math.sin((waves * CROP_SWAY.shiverRate + own) * TURN)
  const reach = CROP_SWAY.lean + CROP_SWAY.windLean * Math.abs(strength)
  return (wave * (1 - CROP_SWAY.shiver) + shiver * CROP_SWAY.shiver) * reach + strength * CROP_SWAY.windPush
}
