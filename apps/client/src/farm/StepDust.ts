import { GROUND_TERRAIN, SOIL_WATER, type Ground } from '@ff2/shared'
import { STEP_DUST_BACK_TILES } from '../constants/character'
import { EFFECT } from '../constants/effects'
import type { WorkEffects } from './WorkEffects'

/**
 * A small puff a little behind the farmer's foot on each step, so it reads as kicked up: dust on earth and dry tilled
 * soil, a flick of blades on grass, nothing on damp (wet or drying) soil.
 */
export class StepDust {
  private lastU = Number.NaN
  private lastV = Number.NaN

  constructor(
    private readonly ground: Ground,
    private readonly effects: WorkEffects,
  ) {}

  /** One step's puff at the foot, (u, v) in tiles. */
  puff(u: number, v: number): void {
    const [backU, backV] = backOffset(u - this.lastU, v - this.lastV)
    this.lastU = u
    this.lastV = v
    const cellU = Math.floor(u)
    const cellV = Math.floor(v)
    if (this.ground.waterAt(cellU, cellV) !== SOIL_WATER.dry) return
    const effect = this.ground.terrainOf(cellU, cellV) === GROUND_TERRAIN.grass ? EFFECT.stepGrass : EFFECT.stepDust
    this.effects.playAtPoint(effect, u + backU, v + backV)
  }
}

/** STEP_DUST_BACK_TILES against the way the farmer moved since the last step (none on the first step). */
export function backOffset(du: number, dv: number): [number, number] {
  const length = Math.hypot(du, dv)
  if (!Number.isFinite(length) || length === 0) return [0, 0]
  return [(-du / length) * STEP_DUST_BACK_TILES, (-dv / length) * STEP_DUST_BACK_TILES]
}
