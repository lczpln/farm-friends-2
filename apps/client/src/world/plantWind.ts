import { PLANT_SWAY } from '../constants/motion'

const TURN = Math.PI * 2

/** The wind over the plants: how hard it blows on the screen and how far its waves have come. */
export interface PlantWind {
  /** -1 (all the way left) to 1 (right). */
  strength: number
  /** Waves passed so far. A running count, so a new wind changes their pace and never makes the plants jump. */
  waves: number
}

/** The wind `deltaMs` later, blowing at `kmh` (negative: to the left). */
export function blowOnPlants(wind: PlantWind, deltaMs: number, kmh: number): void {
  const target = Math.max(-1, Math.min(1, kmh / PLANT_SWAY.fullKmh))
  wind.strength += (target - wind.strength) * Math.min(1, deltaMs / PLANT_SWAY.easeMs)
  wind.waves += (deltaMs / 1000) * (PLANT_SWAY.waveHz + PLANT_SWAY.windWaveHz * Math.abs(wind.strength))
}

/**
 * How far the top of the plant at (x, y) (world px) leans to the right, as a share of its height. A heavy one goes at
 * a slower `pace` than the waves that cross the field.
 */
export function plantLean({ strength, waves }: PlantWind, x: number, y: number, pace = 1): number {
  const downwind = strength < 0 ? -1 : 1
  const along = (downwind * x) / PLANT_SWAY.waveLength.x + y / PLANT_SWAY.waveLength.y
  const own = x * 7.13 + y * 3.7
  const wave = Math.sin((waves * pace - along) * TURN)
  const shiver = Math.sin((waves * pace * PLANT_SWAY.shiverRate + own) * TURN)
  const reach = PLANT_SWAY.lean + PLANT_SWAY.windLean * Math.abs(strength)
  return (wave * (1 - PLANT_SWAY.shiver) + shiver * PLANT_SWAY.shiver) * reach + strength * PLANT_SWAY.windPush
}
