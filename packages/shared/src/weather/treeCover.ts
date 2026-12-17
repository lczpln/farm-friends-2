import { WORLD_COLS } from '../world'
import type { WeatherState } from './weatherTypes'

export interface TreeCoverOptions {
  /** A held cell keeps the cover it was given and does not grow back by itself (the Morro de todos, #199). */
  held?: boolean
}

/** One cell given as its grid coordinates. */
export interface CellRef {
  x: number
  y: number
}

/**
 * Sets the tree cover (0 to 1) of cells, in place. The only way the trees reach the sky is through the model's own
 * terms (transpiration, ground cooling, rising air): no rain rule reads this.
 */
export function setTreeCover(
  state: WeatherState,
  cells: readonly CellRef[],
  cover: number,
  options: TreeCoverOptions = {},
): void {
  const held = options.held ?? false
  const clamped = Math.max(0, Math.min(1, cover))
  for (const ref of cells) {
    const cell = state.cells[ref.y * WORLD_COLS + ref.x]
    if (!cell) continue
    cell.f = clamped
    cell.held = held
  }
}

/** Lets held cells grow back again. */
export function releaseTreeCover(state: WeatherState, cells: readonly CellRef[]): void {
  for (const ref of cells) {
    const cell = state.cells[ref.y * WORLD_COLS + ref.x]
    if (cell) cell.held = false
  }
}
