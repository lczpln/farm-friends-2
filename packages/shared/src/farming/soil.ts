import { GROUND_TERRAIN, SOIL_WATER } from '../ground/constants'
import type { Ground } from '../ground/Ground'

/**
 * Soil work on a map cell, as synchronous rules (validate, then apply) shared by the client (prediction) and later
 * the server. Where it may happen (the plot zone) and what it costs (energy, M2) are decided by the caller.
 */

/**
 * Tilling makes a cell wholly tilled soil (a border cell next to a tilled one too, so a field grows cell by cell),
 * where the borders around it allow it.
 */
export function canTill(ground: Ground, u: number, v: number): boolean {
  return ground.terrainOf(u, v) !== GROUND_TERRAIN.tilled && ground.canSetCell(u, v, GROUND_TERRAIN.tilled)
}

export function till(ground: Ground, u: number, v: number): boolean {
  return canTill(ground, u, v) && ground.setCell(u, v, GROUND_TERRAIN.tilled)
}

/** Watering wets a tilled cell that is dry or drying. */
export function canWater(ground: Ground, u: number, v: number): boolean {
  return ground.terrainOf(u, v) === GROUND_TERRAIN.tilled && !ground.isWet(u, v)
}

export function water(ground: Ground, u: number, v: number): boolean {
  return canWater(ground, u, v) && ground.setWater(u, v, SOIL_WATER.wet)
}
